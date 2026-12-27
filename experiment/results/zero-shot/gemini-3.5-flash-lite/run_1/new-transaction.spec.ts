import { User } from "../../../src/models";

describe("New Transaction", () => {
  let user: User;
  let contact: User;

  beforeEach(() => {
    cy.database("seed", "users").then(() => {
      cy.database("find", "users", { username: "beyonce_giselle" }).then((u: User) => {
        user = u;
        cy.database("find", "users", { username: "janh" }).then((c: User) => {
          contact = c;
          cy.loginByXstate(user.username);
        });
      });
    });
  });

  it("navigates to new transaction screen, searches for user, and performs a payment transaction", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(contact.firstName, { force: true });
    cy.getBySel(`user-list-item-${contact.id}`).should("be.visible").click();

    cy.getBySel("transaction-create-amount-input").type("35.00");
    cy.getBySel("transaction-create-description-input").type("Dinner last night");

    cy.getBySel("transaction-create-submit-payment").click();

    cy.getBySel("new-transaction-return-to-transactions").should("be.visible").click();
    cy.location("pathname").should("equal", "/");
  });

  it("performs a request transaction", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(contact.username, { force: true });
    cy.getBySel(`user-list-item-${contact.id}`).should("be.visible").click();

    cy.getBySel("transaction-create-amount-input").type("150.00");
    cy.getBySel("transaction-create-description-input").type("Concert tickets");

    cy.getBySel("transaction-create-submit-request").click();

    cy.getBySel("new-transaction-create-another-transaction").should("be.visible").click();
    cy.location("pathname").should("equal", "/transaction/new");
  });

  it("validates form fields and disables submit buttons when amount or description is missing", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(contact.firstName, { force: true });
    cy.getBySel(`user-list-item-${contact.id}`).should("be.visible").click();

    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").type("50.00");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    cy.getBySel("transaction-create-description-input").type("Movie tickets");
    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled");
    cy.getBySel("transaction-create-submit-request").should("not.be.disabled");
  });
});
