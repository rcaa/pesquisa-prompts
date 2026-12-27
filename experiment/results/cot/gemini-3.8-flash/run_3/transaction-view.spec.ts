import { User, Transaction } from "../../../src/models";

describe("Transaction View", () => {
  const ctx: { authenticatedUser?: User } = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions/*").as("getTransaction");
    cy.route("GET", "/transactions/public*").as("publicTransactions");
    cy.route("GET", "/transactions/contacts*").as("contactsTransactions");
    cy.route("PATCH", "/transactions/*").as("patchTransaction");
    cy.route("POST", "/comments/*").as("createComment");
    cy.route("POST", "/likes/*").as("createLike");

    cy.database("find", "users").then((user: any) => {
      ctx.authenticatedUser = user;
      cy.loginByXstate(ctx.authenticatedUser.username);
    });
  });

  it("navigates to the transaction view from the transaction list", () => {
    cy.visit("/");
    cy.wait("@publicTransactions");

    cy.getBySelLike("transaction-item").first().click({ force: true });
    cy.location("pathname").should("include", "/transaction");
    cy.getBySel("transaction-detail-header").should("be.visible");
  });

  it("transactions navigation tabs are hidden on a transaction view page", () => {
    cy.database("find", "transactions").then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@getTransaction");

      cy.getBySel("transaction-detail-header").should("be.visible");
      cy.getBySel("nav-transaction-tabs").should("not.exist");
    });
  });

  it("likes a transaction", () => {
    cy.database("filter", "transactions").then((transactions: any[]) => {
      const transaction =
        transactions.find(
          (t: any) =>
            !t.likes || !t.likes.some((l: any) => l.userId === ctx.authenticatedUser!.id)
        ) || transactions[0];

      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@getTransaction");

      cy.getBySelLike("transaction-like-count").then(($count) => {
        const initialLikeCount = parseInt($count.text(), 10) || 0;

        cy.getBySelLike("transaction-like-button").should("not.be.disabled").click();
        cy.wait("@createLike");

        cy.getBySelLike("transaction-like-count").should("contain", initialLikeCount + 1);
        cy.getBySelLike("transaction-like-button").should("be.disabled");
      });
    });
  });

  it("comments on a transaction", () => {
    cy.database("find", "transactions").then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@getTransaction");

      const commentText = "Great transaction! Thanks!";
      cy.getBySelLike("transaction-comment-input").type(`${commentText}{enter}`);
      cy.wait("@createComment");

      cy.getBySelLike("comment-list-item").should("contain", commentText);
    });
  });

  it("accepts a transaction request", () => {
    cy.database("filter", "transactions", {
      requestStatus: "pending",
    }).then((transactions: any[]) => {
      const transaction: Transaction = transactions[0];

      cy.database("find", "users", { id: transaction.receiverId }).then((user: any) => {
        cy.loginByXstate(user.username);
        cy.visit(`/transaction/${transaction.id}`);
        cy.wait("@getTransaction");

        cy.getBySelLike("transaction-accept-request").should("be.visible").click();
        cy.wait("@patchTransaction");

        cy.getBySelLike("transaction-accept-request").should("not.exist");
        cy.getBySelLike("transaction-reject-request").should("not.exist");
        cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");
      });
    });
  });

  it("rejects a transaction request", () => {
    cy.database("filter", "transactions", {
      requestStatus: "pending",
    }).then((transactions: any[]) => {
      const transaction: Transaction = transactions[1] || transactions[0];

      cy.database("find", "users", { id: transaction.receiverId }).then((user: any) => {
        cy.loginByXstate(user.username);
        cy.visit(`/transaction/${transaction.id}`);
        cy.wait("@getTransaction");

        cy.getBySelLike("transaction-reject-request").should("be.visible").click();
        cy.wait("@patchTransaction");

        cy.getBySelLike("transaction-accept-request").should("not.exist");
        cy.getBySelLike("transaction-reject-request").should("not.exist");
        cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");
      });
    });
  });

  it("does not display accept/reject buttons on completed request", () => {
    cy.database("filter", "transactions", {
      requestStatus: "accepted",
    }).then((transactions: any[]) => {
      if (transactions && transactions.length > 0) {
        const transaction: Transaction = transactions[0];

        cy.database("find", "users", { id: transaction.receiverId }).then((user: any) => {
          cy.loginByXstate(user.username);
          cy.visit(`/transaction/${transaction.id}`);
          cy.wait("@getTransaction");

          cy.getBySel("transaction-detail-header").should("be.visible");
          cy.getBySelLike("transaction-accept-request").should("not.exist");
          cy.getBySelLike("transaction-reject-request").should("not.exist");
        });
      } else {
        cy.database("filter", "transactions", {
          requestStatus: "pending",
        }).then((pendingTransactions: any[]) => {
          const transaction: Transaction = pendingTransactions[0];

          cy.database("find", "users", { id: transaction.receiverId }).then((user: any) => {
            cy.loginByXstate(user.username);
            cy.visit(`/transaction/${transaction.id}`);
            cy.wait("@getTransaction");

            cy.getBySelLike("transaction-accept-request").click();
            cy.wait("@patchTransaction");

            cy.getBySelLike("transaction-accept-request").should("not.exist");
            cy.getBySelLike("transaction-reject-request").should("not.exist");
          });
        });
      }
    });
  });
});
