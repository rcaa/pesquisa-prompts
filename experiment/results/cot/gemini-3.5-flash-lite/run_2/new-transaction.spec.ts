import { User } from "../../../src/models";

describe("New Transaction", () => {
  let user: User;
  let contact: User;

  beforeEach(() => {
    cy.database("seed", "users").then(() => {
      cy.database("find", "users", { username: "tAtA35" }).then((u: User) => {
        user = u;
      });
      cy.database("find", "users", { username: "Edgar_Johns99" }).then((c: User) => {
        contact = c;
      });
    });
  });

  it("submits a payment transaction to a contact", () => {
    cy.login(user.username, "s3cret");

    cy.getBySel("nav-top-new-transaction").click();
    cy.url().should("include", "/transaction/new");

    cy.getBySel("user-list-search-input").type(contact.firstName, { delay: 100 });
    cy.getBySelLike(`user-list-item-${contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("35.00");
    cy.getBySel("transaction-create-description-input").type("Dinner last night");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.percySnapshot("New Payment Transaction Success");
  });

  it("submits a request transaction to a contact", () => {
    cy.login(user.username, "s3cret");

    cy.getBySel("nav-top-new-transaction").click();
    cy.url().should("include", "/transaction/new");

    cy.getBySel("user-list-search-input").type(contact.firstName, { delay: 100 });
    cy.getBySelLike(`user-list-item-${contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("50.00");
    cy.getBySel("transaction-create-description-input").type("Movie tickets");
    cy.getBySel("transaction-create-submit-request").click();

    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
  });

  it("validates required fields on transaction amount and note", () => {
    cy.login(user.username, "s3cret");

    cy.getBySel("nav-top-new-transaction").click();
    cy.url().should("include", "/transaction/new");

    cy.getBySel("user-list-search-input").type(contact.firstName, { delay: 100 });
    cy.getBySelLike(`user-list-item-${contact.id}`).click();

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").type("10");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    cy.getBySel("transaction-create-description-input").type("Coffee");
    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled");
    cy.getBySel("transaction-create-submit-request").should("not.be.disabled");
  });
});
