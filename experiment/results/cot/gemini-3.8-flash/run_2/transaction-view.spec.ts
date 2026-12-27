import { User, Transaction } from "../../../src/models";

describe("Transaction View", () => {
  interface TestContext {
    authenticatedUser?: User;
    transaction?: Transaction;
  }

  let ctx: TestContext = {};

  beforeEach(() => {
    ctx = {};

    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions/public*").as("getPublicTransactions");
    cy.route("GET", "/transactions/*").as("getTransaction");
    cy.route("PATCH", "/transactions/*").as("updateTransaction");
    cy.route("POST", "/comments/*").as("createComment");
    cy.route("POST", "/likes/*").as("createLike");

    cy.database("find", "users").then((user: User) => {
      ctx.authenticatedUser = user;
      cy.loginByXstate(ctx.authenticatedUser.username);
    });
  });

  it("transactions navigation tabs are hidden on a transaction view page", () => {
    cy.database("find", "transactions").then((transaction: Transaction) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@getTransaction");

      cy.getBySel("transaction-detail-header").should("be.visible");
      cy.getBySel("nav-public-tab").should("not.exist");
      cy.getBySel("nav-contacts-tab").should("not.exist");
      cy.getBySel("nav-personal-tab").should("not.exist");
    });
  });

  it("likes a transaction", () => {
    cy.database("find", "transactions").then((transaction: Transaction) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@getTransaction");

      cy.getBySelLike("like-count").then(($likeCount) => {
        const initialLikes = parseInt($likeCount.text(), 10) || 0;

        cy.getBySelLike("like-button").should("be.enabled").click();
        cy.wait("@createLike");

        cy.getBySelLike("like-count").should("contain", initialLikes + 1);
        cy.getBySelLike("like-button").should("be.disabled");
      });
    });
  });

  it("comments on a transaction", () => {
    cy.database("find", "transactions").then((transaction: Transaction) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@getTransaction");

      const comments = ["This is my first comment", "This is my second comment"];

      comments.forEach((comment) => {
        cy.getBySelLike("transaction-comment-input").type(`${comment}{enter}`);
        cy.wait("@createComment");
        cy.getBySelLike("comments-list").should("contain", comment);
      });

      cy.getBySelLike("comments-list")
        .children()
        .should("have.length.greaterThan", 0);
    });
  });

  it("accepts a transaction request", () => {
    cy.database("find", "transactions", {
      requestStatus: "pending",
    }).then((transaction: Transaction) => {
      cy.database("find", "users", { id: transaction.receiverId }).then((receiver: User) => {
        cy.switchUser(receiver.username);
        cy.visit(`/transaction/${transaction.id}`);
        cy.wait("@getTransaction");

        cy.getBySelLike("accept-request").should("be.visible").click();
        cy.wait("@updateTransaction");

        cy.getBySelLike("accept-request").should("not.exist");
        cy.getBySelLike("reject-request").should("not.exist");
      });
    });
  });

  it("rejects a transaction request", () => {
    cy.database("find", "transactions", {
      requestStatus: "pending",
    }).then((transaction: Transaction) => {
      cy.database("find", "users", { id: transaction.receiverId }).then((receiver: User) => {
        cy.switchUser(receiver.username);
        cy.visit(`/transaction/${transaction.id}`);
        cy.wait("@getTransaction");

        cy.getBySelLike("reject-request").should("be.visible").click();
        cy.wait("@updateTransaction");

        cy.getBySelLike("accept-request").should("not.exist");
        cy.getBySelLike("reject-request").should("not.exist");
      });
    });
  });

  it("does not display accept/reject buttons on completed transactions", () => {
    cy.database("find", "transactions", { status: "complete" }).then(
      (transaction: Transaction) => {
        cy.visit(`/transaction/${transaction.id}`);
        cy.wait("@getTransaction");

        cy.getBySel("transaction-detail-header").should("be.visible");
        cy.getBySelLike("accept-request").should("not.exist");
        cy.getBySelLike("reject-request").should("not.exist");
      }
    );
  });
});
